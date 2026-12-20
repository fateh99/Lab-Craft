import React, { useEffect, useRef, useState } from 'react';
import {
  safeReleasePointerCapture,
  safeSetPointerCapture,
} from '../../utils/svgInteraction';
import { motion } from 'framer-motion';
import {
  ArrowLeft,
  ArrowRight,
  Info,
  Play,
  RotateCcw,
} from 'lucide-react';
import {
  ApiSpec,
  DissolutionEvaluation,
  DissolutionState,
  generateDissolutionChromatogram,
} from '../../engine/dissolutionEngine';
import { useI18n } from '../../i18n/I18nContext';
import { labAudio } from '../../utils/audio';

interface DissolutionHplcBenchProps {
  state: DissolutionState;
  evaluation: DissolutionEvaluation;
  api1: ApiSpec;
  api2?: ApiSpec;
  quantified: boolean;
  onResetAnalyzerChoice: () => void;
  onTransferHplcVial: () => void;
  onLoadHplcAutosampler: () => void;
  onRunHplcSeparation: () => void;
  onProceedToProfile: () => void;
}

interface FloatingDragPos {
  x: number;
  y: number;
}

/**
 * Single-Hero Hands-On HPLC Autosampler & Dual-Peak Separation Bench.
 * Zero checklist buttons — every action is physically performed on lab hardware:
 * 1. Drag filled Sampling Syringe over 2 mL HPLC Vial (or tap plunger/vial) to dispense with rising liquid animation.
 * 2. Drag filled 2 mL HPLC Vial into glowing Autosampler Tray slot A1 (or tap slot) -> mechanical click + door closes.
 * 3. Tap the glowing hardware INJECT switch on the HPLC chassis -> live animated dual-peak chromatogram -> Step 4 CTA.
 */
export function DissolutionHplcBench({
  state,
  evaluation,
  api1,
  api2,
  quantified,
  onResetAnalyzerChoice,
  onTransferHplcVial,
  onLoadHplcAutosampler,
  onRunHplcSeparation,
  onProceedToProfile,
}: DissolutionHplcBenchProps) {
  const { t, lang, isRtl } = useI18n();
  const ForwardIcon = isRtl ? ArrowLeft : ArrowRight;

  // Local tactile animation & pointer-capture drag state
  const [dispensingPct, setDispensingPct] = useState<number>(
    state.hplcVialFilled ? 100 : 0
  );
  const [isDispensing, setIsDispensing] = useState(false);

  const [draggingSyringe, setDraggingSyringe] = useState(false);
  const [syringePos, setSyringePos] = useState<FloatingDragPos | null>(null);
  const [overVialZone, setOverVialZone] = useState(false);

  const [draggingVial, setDraggingVial] = useState(false);
  const [vialPos, setVialPos] = useState<FloatingDragPos | null>(null);
  const [overSlotZone, setOverSlotZone] = useState(false);

  const vialDropRef = useRef<HTMLDivElement | null>(null);
  const slotDropRef = useRef<HTMLDivElement | null>(null);
  const dispenseTimerRef = useRef<number | null>(null);

  // Keep local fill visual synced if state resets
  useEffect(() => {
    if (!state.hplcVialFilled && !isDispensing) {
      setDispensingPct(0);
    } else if (state.hplcVialFilled) {
      setDispensingPct(100);
    }
  }, [state.hplcVialFilled, isDispensing]);

  useEffect(() => {
    return () => {
      if (dispenseTimerRef.current !== null) {
        window.clearInterval(dispenseTimerRef.current);
        dispenseTimerRef.current = null;
      }
    };
  }, []);

  const isPointInsideRef = (
    ref: React.RefObject<HTMLDivElement | null>,
    clientX: number,
    clientY: number,
    pad = 24
  ): boolean => {
    const el = ref.current;
    if (!el) return false;
    const rect = el.getBoundingClientRect();
    return (
      clientX >= rect.left - pad &&
      clientX <= rect.right + pad &&
      clientY >= rect.top - pad &&
      clientY <= rect.bottom + pad
    );
  };

  // ================= STEP 1: DISPENSE SYRINGE INTO 2 mL HPLC VIAL =================
  const triggerDispenseIntoVial = () => {
    if (state.hplcVialFilled || isDispensing) return;
    setIsDispensing(true);
    labAudio.playLiquidDrop();

    const startMs = performance.now();
    const durationMs = 460;
    dispenseTimerRef.current = window.setInterval(() => {
      const tNorm = Math.min(1, (performance.now() - startMs) / durationMs);
      setDispensingPct(Math.round(tNorm * 100));
      if (tNorm >= 1) {
        if (dispenseTimerRef.current !== null) {
          window.clearInterval(dispenseTimerRef.current);
          dispenseTimerRef.current = null;
        }
        setIsDispensing(false);
        onTransferHplcVial();
      }
    }, 30);
  };

  const handleSyringePointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (state.hplcVialFilled || isDispensing) return;
    e.preventDefault();
    safeSetPointerCapture(e.currentTarget, e.pointerId);
    setDraggingSyringe(true);
    setSyringePos({ x: e.clientX, y: e.clientY });
    setOverVialZone(isPointInsideRef(vialDropRef, e.clientX, e.clientY));
  };

  const handleSyringePointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!draggingSyringe) return;
    e.preventDefault();
    setSyringePos({ x: e.clientX, y: e.clientY });
    setOverVialZone(isPointInsideRef(vialDropRef, e.clientX, e.clientY));
  };

  const handleSyringePointerUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!draggingSyringe) return;
    safeReleasePointerCapture(e.currentTarget, e.pointerId);
    const droppedOnVial = isPointInsideRef(vialDropRef, e.clientX, e.clientY);
    setDraggingSyringe(false);
    setSyringePos(null);
    setOverVialZone(false);

    // If dropped over vial OR quick tap on syringe plunger, dispense into vial
    if (droppedOnVial) {
      triggerDispenseIntoVial();
    }
  };

  // ================= STEP 2: DRAG FILLED VIAL INTO AUTOSAMPLER TRAY SLOT A1 =================
  const triggerLoadIntoAutosampler = () => {
    if (!state.hplcVialFilled || state.hplcVialInAutosampler) return;
    labAudio.playPipetteSnap();
    onLoadHplcAutosampler();
  };

  const handleVialPointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!state.hplcVialFilled || state.hplcVialInAutosampler) return;
    e.preventDefault();
    safeSetPointerCapture(e.currentTarget, e.pointerId);
    setDraggingVial(true);
    setVialPos({ x: e.clientX, y: e.clientY });
    setOverSlotZone(isPointInsideRef(slotDropRef, e.clientX, e.clientY));
  };

  const handleVialPointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!draggingVial) return;
    e.preventDefault();
    setVialPos({ x: e.clientX, y: e.clientY });
    setOverSlotZone(isPointInsideRef(slotDropRef, e.clientX, e.clientY));
  };

  const handleVialPointerUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!draggingVial) return;
    safeReleasePointerCapture(e.currentTarget, e.pointerId);
    const droppedOnSlot = isPointInsideRef(slotDropRef, e.clientX, e.clientY);
    setDraggingVial(false);
    setVialPos(null);
    setOverSlotZone(false);

    if (droppedOnSlot) {
      triggerLoadIntoAutosampler();
    }
  };

  // ================= CHROMATOGRAM MATH =================
  const chromPts = generateDissolutionChromatogram(state, evaluation);
  const maxTimeVisible = (state.hplcProgressPct / 100) * 8.0;
  const visiblePts = chromPts.filter((p) => p.timeMin <= maxTimeVisible);
  const padL = 32;
  const padR = 14;
  const padT = 18;
  const padB = 22;
  const cw = 340;
  const ch = 144;
  const toCx = (min: number) => padL + (min / 8.0) * (cw - padL - padR);
  const toCy = (mau: number) =>
    padT + (ch - padT - padB) - (Math.min(100, mau) / 100) * (ch - padT - padB);
  const chromPath = visiblePts
    .map(
      (p, i) =>
        `${i === 0 ? 'M' : 'L'} ${toCx(p.timeMin).toFixed(1)} ${toCy(p.signalMau).toFixed(1)}`
    )
    .join(' ');

  const canInject =
    state.hplcVialInAutosampler && state.hplcRunStatus === 'idle';
  const vialLiquidPct = state.hplcVialFilled ? 100 : dispensingPct;

  const activeStepCue = !state.hplcVialFilled
    ? t('dissolution.hplcCueFillVial')
    : !state.hplcVialInAutosampler
      ? t('dissolution.hplcCueLoadSlot')
      : state.hplcRunStatus === 'idle'
        ? t('dissolution.hplcCueInject')
        : state.hplcRunStatus === 'running'
          ? t('dissolution.hplcRunning')
          : t('dissolution.hplcCueDone');

  return (
    <div
      data-testid="diss-scene-hplc-bench"
      className="flex-1 min-h-0 w-full max-w-5xl mx-auto px-2.5 sm:px-6 py-1 sm:py-2.5 flex flex-col items-center justify-center overflow-hidden touch-none"
    >
      {/* SINGLE-HERO INTEGRATED HPLC WORKBENCH CARD */}
      <div className="w-full rounded-3xl bg-white/95 border-2 border-slate-200/95 shadow-[0_22px_44px_-16px_rgba(15,23,42,0.2)] p-2.5 sm:p-4 space-y-2 sm:space-y-3">
        {/* Compact Workbench Header */}
        <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
          <div className="min-w-0">
            <h2 className="text-[11px] sm:text-sm font-extrabold text-slate-900 leading-tight">
              {t('dissolution.hplcBenchTitle')}
            </h2>
            <p
              data-testid="diss-hplc-cue"
              className="text-[10px] sm:text-xs font-bold text-sky-700 leading-tight mt-0.5"
            >
              {activeStepCue}
            </p>
          </div>
          <button
            type="button"
            data-testid="diss-switch-analyzer-btn"
            onClick={() => {
              labAudio.playClick();
              onResetAnalyzerChoice();
            }}
            className="text-[10px] sm:text-[11px] font-extrabold text-slate-600 hover:text-sky-700 bg-slate-100 hover:bg-sky-50 border border-slate-200 px-2.5 py-1 rounded-xl inline-flex items-center gap-1 cursor-pointer shrink-0 transition-colors"
          >
            <RotateCcw className="w-3 h-3" />
            <span>{t('dissolution.routeSwitchBtn')}</span>
          </button>
        </div>

        {/* 2-ZONE HARDWARE + CHROMATOGRAM STUDIO */}
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 sm:gap-3.5 items-stretch">
          {/* ZONE A: HANDS-ON SYRINGE -> 2 mL VIAL -> AUTOSAMPLER HARDWARE BAY */}
          <div className="sm:col-span-6 rounded-2xl bg-slate-50/90 border border-slate-200 p-2 sm:p-3 flex flex-col justify-between gap-2">
            {/* Upper Bench Surface: Syringe + 2 mL HPLC Vial */}
            <div className="grid grid-cols-2 gap-2 items-stretch">
              {/* 1. Filled Sampling Syringe (Drag over vial OR tap plunger to dispense) */}
              <button
                type="button"
                data-testid="diss-hplc-syringe"
                aria-label={t('dissolution.hplcSyringeAria')}
                disabled={state.hplcVialFilled || isDispensing}
                onPointerDown={handleSyringePointerDown}
                onPointerMove={handleSyringePointerMove}
                onPointerUp={handleSyringePointerUp}
                onPointerCancel={(e) => {
                  safeReleasePointerCapture(e.currentTarget, e.pointerId);
                  setDraggingSyringe(false);
                  setSyringePos(null);
                  setOverVialZone(false);
                }}
                onLostPointerCapture={() => {
                  setDraggingSyringe(false);
                  setSyringePos(null);
                  setOverVialZone(false);
                }}
                onClick={() => {
                  // Smart mobile/accessibility tap fallback on syringe plunger
                  if (!state.hplcVialFilled && !isDispensing) {
                    triggerDispenseIntoVial();
                  }
                }}
                className={`touch-none rounded-xl border-2 p-2 flex flex-col items-center justify-center gap-1 transition-all ${
                  state.hplcVialFilled
                    ? 'bg-slate-100/70 border-slate-200 opacity-55 cursor-default'
                    : draggingSyringe
                      ? 'bg-sky-100/60 border-sky-400 border-dashed scale-95 cursor-grabbing'
                      : 'bg-white border-sky-300 hover:border-sky-500 hover:shadow-sm cursor-grab'
                }`}
              >
                <svg
                  viewBox="0 0 88 68"
                  className="w-16 h-12 sm:w-20 sm:h-14 pointer-events-none"
                  aria-hidden="true"
                >
                  {/* Plunger Handle */}
                  <rect
                    x="32"
                    y={4 + (vialLiquidPct / 100) * 14}
                    width="24"
                    height="5"
                    rx="2.5"
                    fill="#0284C7"
                  />
                  <rect
                    x="41.5"
                    y={9 + (vialLiquidPct / 100) * 14}
                    width="5"
                    height={16 - (vialLiquidPct / 100) * 6}
                    fill="#94A3B8"
                  />
                  {/* Barrel */}
                  <rect
                    x="33"
                    y="18"
                    width="22"
                    height="32"
                    rx="3"
                    fill="#F8FAFC"
                    stroke="#475569"
                    strokeWidth="1.6"
                  />
                  {/* Filtered Aliquot Liquid inside Syringe */}
                  {vialLiquidPct < 100 && (
                    <rect
                      x="35"
                      y={22 + (vialLiquidPct / 100) * 26}
                      width="18"
                      height={Math.max(0, 26 - (vialLiquidPct / 100) * 26)}
                      fill="#38BDF8"
                      fillOpacity="0.8"
                    />
                  )}
                  {/* Cannula Filter Hub + Needle */}
                  <rect x="38" y="50" width="12" height="5" rx="2" fill="#10B981" />
                  <line
                    x1="44"
                    y1="55"
                    x2="44"
                    y2="65"
                    stroke="#475569"
                    strokeWidth="2"
                    strokeLinecap="round"
                  />
                </svg>
                <span className="text-[10px] sm:text-[11px] font-extrabold text-slate-800 leading-tight text-center">
                  {t('dissolution.hplcSyringeLabel')}
                </span>
                <span className="text-[9px] font-bold text-sky-700 leading-tight text-center">
                  {state.hplcVialFilled
                    ? t('dissolution.hplcSyringeEmpty')
                    : t('dissolution.hplcSyringeDragHint')}
                </span>
              </button>

              {/* 2. 2 mL HPLC Vial (Drop Target for Syringe -> Draggable Vial to Autosampler) */}
              <div
                ref={vialDropRef}
                data-testid="diss-hplc-vial-zone"
                className={`rounded-xl border-2 p-2 flex flex-col items-center justify-center transition-all ${
                  overVialZone
                    ? 'bg-emerald-50 border-emerald-500 ring-2 ring-emerald-300/70 scale-[1.02]'
                    : state.hplcVialInAutosampler
                      ? 'bg-slate-100/70 border-dashed border-slate-300'
                      : state.hplcVialFilled
                        ? 'bg-violet-50/70 border-violet-400 shadow-xs'
                        : 'bg-white border-dashed border-slate-300 hover:border-sky-400'
                }`}
              >
                <button
                  type="button"
                  data-testid="diss-hplc-vial"
                  aria-label={t('dissolution.hplcVialAria')}
                  disabled={state.hplcVialInAutosampler}
                  onPointerDown={handleVialPointerDown}
                  onPointerMove={handleVialPointerMove}
                  onPointerUp={handleVialPointerUp}
                  onPointerCancel={(e) => {
                    safeReleasePointerCapture(e.currentTarget, e.pointerId);
                    setDraggingVial(false);
                    setVialPos(null);
                    setOverSlotZone(false);
                  }}
                  onLostPointerCapture={() => {
                    setDraggingVial(false);
                    setVialPos(null);
                    setOverSlotZone(false);
                  }}
                  onClick={() => {
                    // Smart mobile fallback: tap empty vial to dispense syringe; tap filled vial if needed
                    if (!state.hplcVialFilled && !isDispensing) {
                      triggerDispenseIntoVial();
                    }
                  }}
                  className={`touch-none w-full flex flex-col items-center justify-center gap-1 ${
                    state.hplcVialInAutosampler
                      ? 'cursor-default opacity-60'
                      : state.hplcVialFilled
                        ? draggingVial
                          ? 'cursor-grabbing opacity-40'
                          : 'cursor-grab'
                        : 'cursor-pointer'
                  }`}
                >
                  <svg
                    viewBox="0 0 88 68"
                    className="w-16 h-12 sm:w-20 sm:h-14 pointer-events-none"
                    aria-hidden="true"
                  >
                    {/* Live Pour Stream while dispensing */}
                    {isDispensing && (
                      <line
                        x1="44"
                        y1="2"
                        x2="44"
                        y2={56 - (vialLiquidPct / 100) * 30}
                        stroke="#0EA5E9"
                        strokeWidth="2.5"
                        strokeDasharray="3 2"
                      />
                    )}
                    {/* Vial Outline (if still on bench, not yet in autosampler) */}
                    {!state.hplcVialInAutosampler ? (
                      <g>
                        {/* Crimp Septum Cap (snaps on once filled) */}
                        {state.hplcVialFilled ? (
                          <>
                            <rect
                              x="35"
                              y="8"
                              width="18"
                              height="8"
                              rx="2"
                              fill="#2563EB"
                            />
                            <rect
                              x="39"
                              y="6"
                              width="10"
                              height="3"
                              rx="1"
                              fill="#93C5FD"
                            />
                          </>
                        ) : (
                          <rect
                            x="37"
                            y="13"
                            width="14"
                            height="4"
                            rx="1"
                            fill="none"
                            stroke="#64748B"
                            strokeWidth="1.5"
                          />
                        )}
                        {/* Glass Vial Body */}
                        <path
                          d="M37 17 L51 17 L55 24 L55 58 Q55 62 51 62 L37 62 Q33 62 33 58 L33 24 Z"
                          fill="#FFFFFF"
                          stroke={state.hplcVialFilled ? '#7C3AED' : '#64748B'}
                          strokeWidth="1.7"
                        />
                        {/* Rising Filtered Sample Liquid */}
                        {vialLiquidPct > 0 && (
                          <rect
                            x="34.5"
                            y={60 - (vialLiquidPct / 100) * 32}
                            width="19"
                            height={(vialLiquidPct / 100) * 32}
                            rx="1.5"
                            fill="#38BDF8"
                            fillOpacity="0.82"
                          />
                        )}
                        {/* Graduation Marks */}
                        <line x1="48" y1="34" x2="53" y2="34" stroke="#94A3B8" strokeWidth="1" />
                        <line x1="48" y1="44" x2="53" y2="44" stroke="#94A3B8" strokeWidth="1" />
                        <line x1="48" y1="54" x2="53" y2="54" stroke="#94A3B8" strokeWidth="1" />
                      </g>
                    ) : (
                      <text
                        x="44"
                        y="38"
                        textAnchor="middle"
                        fill="#64748B"
                        fontSize="9"
                        fontFamily="JetBrains Mono, monospace"
                        fontWeight="700"
                        direction={lang === 'ar' ? 'rtl' : 'ltr'}
                        unicodeBidi="embed"
                      >
                        {lang === 'ar' ? 'في الخانة A1' : 'IN SLOT A1'}
                      </text>
                    )}
                  </svg>
                  <span className="text-[10px] sm:text-[11px] font-extrabold text-slate-800 leading-tight text-center">
                    {t('dissolution.hplcVialLabel')}
                  </span>
                  <span
                    className={`text-[9px] font-bold leading-tight text-center ${
                      state.hplcVialInAutosampler
                        ? 'text-emerald-700'
                        : state.hplcVialFilled
                          ? 'text-violet-700'
                          : 'text-slate-500'
                    }`}
                  >
                    {state.hplcVialInAutosampler
                      ? t('dissolution.hplcVialSeated')
                      : state.hplcVialFilled
                        ? t('dissolution.hplcVialDragHint')
                        : t('dissolution.hplcVialEmptyHint')}
                  </span>
                </button>
              </div>
            </div>

            {/* Lower Bench Hardware: Brand-Neutral HPLC Autosampler Tray + INJECT Switch */}
            <div className="rounded-2xl bg-slate-900 border-2 border-slate-700 p-2.5 sm:p-3 text-white space-y-2 shadow-inner">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <span
                    className={`w-2 h-2 rounded-full ${
                      state.hplcRunStatus === 'running'
                        ? 'bg-amber-400 animate-pulse'
                        : state.hplcRunStatus === 'complete'
                          ? 'bg-emerald-400'
                          : state.hplcVialInAutosampler
                            ? 'bg-violet-400 animate-pulse'
                            : 'bg-slate-500'
                    }`}
                  />
                  <span className="font-lab-mono text-[10px] font-bold tracking-wider uppercase text-slate-300">
                    AUTOSAMPLER TRAY · A1
                  </span>
                </div>
                <span
                  data-testid={
                    state.hplcVialInAutosampler
                      ? 'diss-hplc-door-closed'
                      : 'diss-hplc-door-open'
                  }
                  className={`font-lab-mono text-[9px] font-extrabold px-1.5 py-0.5 rounded ${
                    state.hplcVialInAutosampler
                      ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                      : 'bg-slate-800 text-slate-400 border border-slate-700'
                  }`}
                >
                  {state.hplcVialInAutosampler
                    ? t('dissolution.hplcDoorClosed')
                    : t('dissolution.hplcDoorOpen')}
                </span>
              </div>

              <div className="grid grid-cols-12 gap-2 items-center">
                {/* Interactive Autosampler Tray Slot Drop Zone */}
                <div
                  ref={slotDropRef}
                  className="col-span-7"
                >
                  <button
                    type="button"
                    data-testid="diss-hplc-autosampler-slot"
                    aria-label={t('dissolution.hplcSlotAria')}
                    disabled={!state.hplcVialFilled || state.hplcVialInAutosampler}
                    onClick={() => {
                      // Smart mobile fallback: tap glowing slot once vial is filled
                      triggerLoadIntoAutosampler();
                    }}
                    className={`touch-none relative w-full h-20 sm:h-24 rounded-xl border-2 overflow-hidden flex items-center justify-center transition-all ${
                      overSlotZone
                        ? 'bg-emerald-950/80 border-emerald-400 ring-2 ring-emerald-400/70'
                        : state.hplcVialInAutosampler
                          ? 'bg-slate-950 border-emerald-500/60 cursor-default'
                          : state.hplcVialFilled
                            ? 'bg-violet-950/40 border-violet-400 hover:border-violet-300 cursor-pointer'
                            : 'bg-slate-950/70 border-slate-700 cursor-not-allowed'
                    }`}
                  >
                    <svg
                      viewBox="0 0 180 80"
                      className="w-full h-full pointer-events-none"
                      aria-hidden="true"
                    >
                      {/* Autosampler Needle Arm */}
                      <rect x="38" y="4" width="24" height="6" rx="2" fill="#475569" />
                      <motion.line
                        x1="50"
                        x2="50"
                        y1="10"
                        animate={{
                          y2: state.hplcRunStatus === 'running' ? 42 : 20,
                        }}
                        transition={{ duration: 0.35 }}
                        stroke="#E2E8F0"
                        strokeWidth="2"
                      />

                      {/* Tray Base Plate */}
                      <rect x="14" y="62" width="152" height="10" rx="3" fill="#334155" />

                      {/* Slot A1 (Target Glowing Slot) */}
                      <rect
                        x="36"
                        y="32"
                        width="28"
                        height="30"
                        rx="4"
                        fill={
                          state.hplcVialInAutosampler
                            ? '#0F172A'
                            : state.hplcVialFilled
                              ? '#2E1065'
                              : '#1E293B'
                        }
                        stroke={
                          overSlotZone
                            ? '#34D399'
                            : state.hplcVialInAutosampler
                              ? '#10B981'
                              : state.hplcVialFilled
                                ? '#A78BFA'
                                : '#475569'
                        }
                        strokeWidth="1.6"
                        strokeDasharray={
                          state.hplcVialInAutosampler ? undefined : '3 2'
                        }
                      />

                      {/* Seated Filled Vial inside Slot A1 */}
                      {state.hplcVialInAutosampler && (
                        <g>
                          <rect x="44" y="29" width="12" height="5" rx="1.5" fill="#2563EB" />
                          <rect
                            x="41"
                            y="34"
                            width="18"
                            height="26"
                            rx="2"
                            fill="#F8FAFC"
                            stroke="#7C3AED"
                            strokeWidth="1.2"
                          />
                          <rect
                            x="42.5"
                            y="42"
                            width="15"
                            height="17"
                            rx="1"
                            fill="#38BDF8"
                            fillOpacity="0.88"
                          />
                        </g>
                      )}

                      {/* Neighbor Reference Slots A2 / A3 */}
                      <rect x="82" y="42" width="24" height="20" rx="3" fill="#1E293B" stroke="#334155" />
                      <rect x="122" y="42" width="24" height="20" rx="3" fill="#1E293B" stroke="#334155" />
                      <text x="50" y="70" textAnchor="middle" fill="#E2E8F0" fontSize="7.5" fontFamily="JetBrains Mono, monospace" fontWeight="700">
                        A1
                      </text>
                      <text x="94" y="70" textAnchor="middle" fill="#64748B" fontSize="7.5" fontFamily="JetBrains Mono, monospace">
                        A2
                      </text>
                      <text x="134" y="70" textAnchor="middle" fill="#64748B" fontSize="7.5" fontFamily="JetBrains Mono, monospace">
                        A3
                      </text>
                    </svg>

                    {/* Animated Sliding Tinted Glass Chamber Door */}
                    <motion.div
                      initial={false}
                      animate={{
                        y: state.hplcVialInAutosampler ? '0%' : '-100%',
                        opacity: state.hplcVialInAutosampler ? 1 : 0,
                      }}
                      transition={{ type: 'spring', stiffness: 260, damping: 24 }}
                      className="pointer-events-none absolute inset-0 bg-sky-400/10 border-b-2 border-sky-300/45 backdrop-blur-[0.5px]"
                    />
                  </button>
                </div>

                {/* Hardware INJECT / حقن Control on HPLC Fascia */}
                <div className="col-span-5 flex flex-col items-stretch justify-center gap-1.5">
                  {state.hplcRunStatus === 'complete' ? (
                    <div
                      data-testid="diss-hplc-hw-done"
                      className="h-20 sm:h-24 rounded-xl bg-emerald-950/70 border border-emerald-500/60 flex flex-col items-center justify-center px-2 text-center gap-1"
                    >
                      <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 shadow-[0_0_8px_#34D399]" />
                      <span className="font-lab-mono text-[10px] font-extrabold text-emerald-300 tracking-wider">
                        {t('dissolution.hplcHwDone')}
                      </span>
                    </div>
                  ) : (
                    <button
                      type="button"
                      data-testid="diss-hplc-inject-btn"
                      disabled={!canInject}
                      onClick={() => {
                        labAudio.playThermalBeep();
                        onRunHplcSeparation();
                      }}
                      className={`tactile-btn h-20 sm:h-24 rounded-xl border-2 px-2 flex flex-col items-center justify-center gap-1 transition-all touch-none ${
                        state.hplcRunStatus === 'running'
                          ? 'bg-amber-500/20 border-amber-400 text-amber-200 cursor-wait'
                          : canInject
                            ? 'bg-violet-600 hover:bg-violet-500 border-violet-400 text-white shadow-[0_0_20px_rgba(139,92,246,0.55)] cursor-pointer'
                            : 'bg-slate-800 border-slate-700 text-slate-500 cursor-not-allowed'
                      }`}
                    >
                      <Play className="w-5 h-5 shrink-0" aria-hidden="true" />
                      <span className="text-xs sm:text-sm font-extrabold tracking-wide leading-none">
                        {state.hplcRunStatus === 'running'
                          ? `${state.hplcProgressPct}%`
                          : t('dissolution.hplcInjectKey')}
                      </span>
                      <span className="font-lab-mono text-[8.5px] opacity-80">
                        {state.hplcRunStatus === 'running' ? 'RUNNING' : 'INJECT'}
                      </span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* ZONE B: LIVE DUAL-PEAK CHROMATOGRAM MONITOR + SINGLE STEP 4 CTA */}
          <div className="sm:col-span-6 flex flex-col justify-between gap-2">
            <div className="rounded-2xl bg-slate-950 border border-slate-800 p-2.5 sm:p-3 space-y-2 flex-1 flex flex-col justify-between">
              {/* Live Peak Quantification Readouts */}
              <div className="grid grid-cols-2 gap-1.5">
                <div className="rounded-xl bg-slate-900 border border-slate-800 px-2.5 py-1.5 flex items-center justify-between gap-1.5">
                  <div className="min-w-0">
                    <div className="text-[9.5px] font-bold text-sky-300 truncate">
                      {t('dissolution.hplcPeakLabel')} 1 ·{' '}
                      {lang === 'ar' ? api1.nameAr : api1.nameEn}
                    </div>
                    <div
                      dir="ltr"
                      className="font-lab-mono text-[9.5px] text-slate-400"
                    >
                      Rt = {api1.retentionTimeMin.toFixed(1)} min
                    </div>
                  </div>
                  <span
                    dir="ltr"
                    data-testid="diss-hplc-api1-pct"
                    className="font-lab-mono text-xs sm:text-sm font-extrabold text-emerald-400 tabular-nums shrink-0"
                  >
                    {state.hplcProgressPct >= 45
                      ? `${evaluation.releaseAt30MinPct.toFixed(1)}%`
                      : '—'}
                  </span>
                </div>

                {api2 ? (
                  <div className="rounded-xl bg-slate-900 border border-slate-800 px-2.5 py-1.5 flex items-center justify-between gap-1.5">
                    <div className="min-w-0">
                      <div className="text-[9.5px] font-bold text-violet-300 truncate">
                        {t('dissolution.hplcPeakLabel')} 2 ·{' '}
                        {lang === 'ar' ? api2.nameAr : api2.nameEn}
                      </div>
                      <div
                        dir="ltr"
                        className="font-lab-mono text-[9.5px] text-slate-400"
                      >
                        Rt = {api2.retentionTimeMin.toFixed(1)} min
                      </div>
                    </div>
                    <span
                      dir="ltr"
                      data-testid="diss-hplc-api2-pct"
                      className="font-lab-mono text-xs sm:text-sm font-extrabold text-violet-300 tabular-nums shrink-0"
                    >
                      {state.hplcProgressPct >= 75 &&
                      evaluation.releaseApi2At30MinPct !== null
                        ? `${evaluation.releaseApi2At30MinPct.toFixed(1)}%`
                        : '—'}
                    </span>
                  </div>
                ) : (
                  <div className="rounded-xl bg-slate-900 border border-slate-800 px-2.5 py-1.5 flex items-center justify-between">
                    <span className="text-[9.5px] font-bold text-slate-400">
                      C18 RP-HPLC
                    </span>
                    <span
                      dir="ltr"
                      className="font-lab-mono text-xs font-extrabold text-sky-300"
                    >
                      {state.hplcProgressPct}%
                    </span>
                  </div>
                )}
              </div>

              {/* Strict-LTR Live HPLC Chromatogram SVG */}
              <div dir="ltr" className="w-full">
                <svg
                  direction="ltr"
                  style={{ direction: 'ltr' }}
                  viewBox={`0 0 ${cw} ${ch}`}
                  className="w-full h-32 sm:h-44"
                  role="img"
                  aria-label="Live HPLC Separation Chromatogram"
                >
                  {[0, 2, 4, 6, 8].map((min) => (
                    <g key={min}>
                      <line
                        x1={toCx(min)}
                        y1={padT}
                        x2={toCx(min)}
                        y2={ch - padB}
                        stroke="#1E293B"
                        strokeWidth="1"
                      />
                      <text
                        x={toCx(min)}
                        y={ch - 6}
                        textAnchor="middle"
                        fill="#94A3B8"
                        fontSize="8"
                        fontFamily="JetBrains Mono, monospace"
                      >
                        {min}m
                      </text>
                    </g>
                  ))}
                  {[0, 50, 100].map((mau) => (
                    <g key={mau}>
                      <line
                        x1={padL}
                        y1={toCy(mau)}
                        x2={cw - padR}
                        y2={toCy(mau)}
                        stroke="#1E293B"
                        strokeWidth="1"
                      />
                      <text
                        x={padL - 5}
                        y={toCy(mau) + 3}
                        textAnchor="end"
                        fill="#94A3B8"
                        fontSize="8"
                        fontFamily="JetBrains Mono, monospace"
                      >
                        {mau}
                      </text>
                    </g>
                  ))}

                  {/* Standby Flat Baseline before injection */}
                  {!chromPath && (
                    <line
                      x1={padL}
                      y1={toCy(1.5)}
                      x2={cw - padR}
                      y2={toCy(1.5)}
                      stroke="#334155"
                      strokeWidth="1.5"
                      strokeDasharray="4 4"
                    />
                  )}

                  {/* Live Separation Trace */}
                  {chromPath && (
                    <path
                      d={chromPath}
                      fill="none"
                      stroke="#38BDF8"
                      strokeWidth="2.3"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  )}

                  {/* Peak 1 Label */}
                  {maxTimeVisible >= api1.retentionTimeMin + 0.3 && (
                    <text
                      x={toCx(api1.retentionTimeMin)}
                      y={Math.max(
                        13,
                        toCy((evaluation.releaseAt30MinPct / 100) * 86) - 6
                      )}
                      textAnchor="middle"
                      fill="#38BDF8"
                      fontSize="8.5"
                      fontFamily="JetBrains Mono, monospace"
                      fontWeight="800"
                    >
                      API 1 ({api1.retentionTimeMin}m)
                    </text>
                  )}

                  {/* Peak 2 Label (Multi-API) */}
                  {api2 &&
                    evaluation.releaseApi2At30MinPct !== null &&
                    maxTimeVisible >= api2.retentionTimeMin + 0.3 && (
                      <text
                        x={toCx(api2.retentionTimeMin)}
                        y={Math.max(
                          13,
                          toCy((evaluation.releaseApi2At30MinPct / 100) * 68) - 6
                        )}
                        textAnchor="middle"
                        fill="#C4B5FD"
                        fontSize="8.5"
                        fontFamily="JetBrains Mono, monospace"
                        fontWeight="800"
                      >
                        API 2 ({api2.retentionTimeMin}m)
                      </text>
                    )}
                </svg>
              </div>
            </div>

            {/* Single-API Efficiency Advisory (if applicable) */}
            {evaluation.hplcSingleApiAdvisory && (
              <div
                data-testid="diss-hplc-single-advisory"
                className="rounded-xl bg-sky-50 border border-sky-200 px-2.5 py-1.5 text-[10px] font-bold text-sky-900 flex items-start gap-1.5"
              >
                <Info className="w-3.5 h-3.5 text-sky-600 shrink-0 mt-0.5" />
                <span>{t('dissolution.hplcSingleApiNote')}</span>
              </div>
            )}

            {/* SINGLE CLEAR NEXT-STEP CTA TO STEP 4 (USP <711> CURVE) */}
            {quantified && (
              <button
                type="button"
                data-testid="diss-goto-profile"
                onClick={() => {
                  labAudio.playClick();
                  onProceedToProfile();
                }}
                className="tactile-btn w-full h-10 sm:h-11 px-5 rounded-xl bg-emerald-500 hover:bg-emerald-600 border-emerald-600 text-white text-xs sm:text-sm font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer shadow-md"
              >
                <span>{t('dissolution.proceedToProfile')}</span>
                <ForwardIcon className="w-4 h-4 shrink-0" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* FLOATING DRAG GHOST: SAMPLING SYRINGE */}
      {draggingSyringe && syringePos && (
        <div
          aria-hidden="true"
          style={{
            position: 'fixed',
            left: syringePos.x,
            top: syringePos.y,
            transform: 'translate(-50%, -50%) rotate(-18deg)',
            zIndex: 60,
            pointerEvents: 'none',
          }}
          className="rounded-2xl bg-white/95 border-2 border-sky-500 shadow-xl px-2.5 py-1.5 flex items-center gap-1.5"
        >
          <span className="w-3 h-3 rounded-full bg-sky-400" />
          <span className="font-lab-mono text-[11px] font-extrabold text-sky-900">
            10.0 mL Syringe
          </span>
        </div>
      )}

      {/* FLOATING DRAG GHOST: FILLED 2 mL HPLC VIAL */}
      {draggingVial && vialPos && (
        <div
          aria-hidden="true"
          style={{
            position: 'fixed',
            left: vialPos.x,
            top: vialPos.y,
            transform: 'translate(-50%, -50%)',
            zIndex: 60,
            pointerEvents: 'none',
          }}
          className="rounded-2xl bg-white/95 border-2 border-violet-500 shadow-xl px-2.5 py-1.5 flex items-center gap-1.5"
        >
          <span className="w-3 h-3 rounded-sm bg-violet-500" />
          <span className="font-lab-mono text-[11px] font-extrabold text-violet-900">
            2 mL HPLC Vial
          </span>
        </div>
      )}
    </div>
  );
}

import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertTriangle, Droplets, Filter, Sparkles, Waves } from 'lucide-react';
import {
  FirstPersonHplcState,
  SYRINGE_DRAG_SENSITIVITY_PX,
  SYRINGE_MIN_DISPENSE_PCT,
  canDispenseSyringe,
  computeSyringePlungerStep,
  getRemainingSyringePct,
} from '../../engine/hplcBenchEngine';
import { useI18n } from '../../i18n/I18nContext';
import { useViewportLayout } from '../../hooks/useViewportLayout';
import { labAudio } from '../../utils/audio';
import {
  safeReleasePointerCapture,
  safeSetPointerCapture,
} from '../../utils/svgInteraction';

interface HplcPrepFiltrationSceneProps {
  bench: FirstPersonHplcState;
  subStage: 'dilution' | 'filtration';
  onChangeSubStage: (sub: 'dilution' | 'filtration') => void;
  onPourSolvent: (amountMl: number) => void;
  onPlaceFlaskInBath: () => void;
  onFlipBathSwitch: () => void;
  onAdvanceFilterFold: () => void;
  onPlaceConeInFunnel: () => void;
  onPourFlaskIntoFunnel: (amountPct: number) => void;
  onDrawSyringe: (pct: number) => void;
  onAttachFilter045: () => void;
  onDispenseToVial: (pct: number) => void;
  onCompleteToHplc: () => void;
}

/**
 * Scene 2 — Ultrasonic & Filtration Studio.
 * Two fluid Single-Hero sub-stages (zero modal popups, zero action buttons):
 *   2A: Volumetric Flask + Hold-to-Pour Diluent + Ultrasonic Bath (drag flask in, flip PWR switch -> live water ripples)
 *   2B: Swipe-to-Fold Filter Paper -> Drag Cone to Funnel -> Pour Filtrate -> Syringe Pull -> Snap 0.45 µm Filter -> Push Plunger into 2 mL Vial
 */
export function HplcPrepFiltrationScene({
  bench,
  subStage,
  onChangeSubStage,
  onPourSolvent,
  onPlaceFlaskInBath,
  onFlipBathSwitch,
  onAdvanceFilterFold,
  onPlaceConeInFunnel,
  onPourFlaskIntoFunnel,
  onDrawSyringe,
  onAttachFilter045,
  onDispenseToVial,
  onCompleteToHplc,
}: HplcPrepFiltrationSceneProps) {
  const { t } = useI18n();
  const { isShortLandscape } = useViewportLayout();
  const [pouringDiluent, setPouringDiluent] = useState(false);
  const [pouringFunnel, setPouringFunnel] = useState(false);
  const [dragState, setDragState] = useState<{
    kind: 'flask' | 'cone' | 'filter045';
    x: number;
    y: number;
    overTarget: boolean;
  } | null>(null);

  const bathRef = useRef<HTMLDivElement>(null);
  const funnelRef = useRef<HTMLDivElement>(null);
  const syringeTipRef = useRef<HTMLDivElement>(null);
  const rippleCanvasRef = useRef<HTMLCanvasElement>(null);
  const swipeStartRef = useRef<{ x: number; y: number } | null>(null);

  const pourTimerRef = useRef<number | null>(null);
  const funnelTimerRef = useRef<number | null>(null);

  const [plungerDragActive, setPlungerDragActive] = useState<'idle' | 'draw' | 'dispense'>('idle');
  const plungerSessionRef = useRef<{
    pointerId: number;
    captured: boolean;
    startY: number;
    minY: number;
    startSyringePct: number;
    startVialPct: number;
    peakSyringePct: number;
  } | null>(null);
  const completedVialRef = useRef(false);

  const benchRef = useRef(bench);
  benchRef.current = bench;

  useEffect(() => {
    if (bench.vialVolumePct < 100) {
      completedVialRef.current = false;
    }
  }, [bench.vialVolumePct]);

  // Hold-to-dispense Diluent stream (MeOH/H2O) with real-time pitch-rising pour audio
  useEffect(() => {
    if (!pouringDiluent) {
      if (pourTimerRef.current !== null) {
        window.clearInterval(pourTimerRef.current);
        pourTimerRef.current = null;
      }
      labAudio.stopPourLoop();
      return;
    }

    const startRatio = Math.min(1, benchRef.current.flaskSolventMl / 100);
    labAudio.startPourLoop(startRatio);
    pourTimerRef.current = window.setInterval(() => {
      const currentMl = benchRef.current.flaskSolventMl;
      if (currentMl >= 100) {
        setPouringDiluent(false);
        return;
      }
      const nextRatio = Math.min(1, (currentMl + 2) / 100);
      labAudio.updatePourPitch(nextRatio);
      onPourSolvent(2);
    }, 55);

    return () => {
      if (pourTimerRef.current !== null) {
        window.clearInterval(pourTimerRef.current);
        pourTimerRef.current = null;
      }
      labAudio.stopPourLoop();
    };
  }, [pouringDiluent, onPourSolvent]);

  // Hold-to-pour Volumetric Flask into Funnel
  useEffect(() => {
    if (!pouringFunnel) {
      if (funnelTimerRef.current !== null) {
        window.clearInterval(funnelTimerRef.current);
        funnelTimerRef.current = null;
      }
      labAudio.stopPourLoop();
      return;
    }

    labAudio.startPourLoop(0.5);
    funnelTimerRef.current = window.setInterval(() => {
      if (benchRef.current.beakerFiltratePct >= 100) {
        setPouringFunnel(false);
        return;
      }
      onPourFlaskIntoFunnel(12);
    }, 95);

    return () => {
      if (funnelTimerRef.current !== null) {
        window.clearInterval(funnelTimerRef.current);
        funnelTimerRef.current = null;
      }
      labAudio.stopPourLoop();
    };
  }, [pouringFunnel, onPourFlaskIntoFunnel]);

  // On-demand Ultrasonic Bath Cavitation Ripples Canvas
  useEffect(() => {
    const canvas = rippleCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    if (!bench.bathSwitchOn) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      return;
    }

    let alive = true;
    let rafId = 0;

    const draw = (now: number) => {
      if (!alive) return;
      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      const tSec = now * 0.008;
      // Concentric ultrasonic ripples
      for (let i = 0; i < 4; i++) {
        const phase = (tSec + i * 0.7) % 2.8;
        const r = 10 + phase * 32;
        const alpha = Math.max(0, 0.55 - phase * 0.19);
        ctx.strokeStyle = `rgba(56, 189, 248, ${alpha})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(w * 0.5, h * 0.58, r, r * 0.32, 0, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Micro cavitation shimmer bubbles
      ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
      for (let i = 0; i < 14; i++) {
        const bx = ((i * 37 + now * 0.04) % (w - 20)) + 10;
        const by = h - ((i * 23 + now * 0.09) % (h - 14)) - 6;
        ctx.beginPath();
        ctx.arc(bx, by, 1.8, 0, Math.PI * 2);
        ctx.fill();
      }

      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);
    return () => {
      alive = false;
      cancelAnimationFrame(rafId);
    };
  }, [bench.bathSwitchOn]);

  const hitEl = (el: HTMLElement | null, x: number, y: number, pad = 24) => {
    if (!el) return false;
    const r = el.getBoundingClientRect();
    return (
      x >= r.left - pad &&
      x <= r.right + pad &&
      y >= r.top - pad &&
      y <= r.bottom + pad
    );
  };

  const startPhysicalDrag = (
    kind: 'flask' | 'cone' | 'filter045',
    e: React.PointerEvent
  ) => {
    e.preventDefault();
    labAudio.playClick();

    const getTargetEl = () => {
      if (kind === 'flask') return bathRef.current;
      if (kind === 'cone') return funnelRef.current;
      return syringeTipRef.current;
    };

    const update = (cx: number, cy: number) => {
      setDragState({
        kind,
        x: cx,
        y: cy,
        overTarget: hitEl(getTargetEl(), cx, cy, 28),
      });
    };

    const originX = e.clientX;
    const originY = e.clientY;
    update(originX, originY);

    const onMove = (ev: PointerEvent) => update(ev.clientX, ev.clientY);
    const onUp = (ev: PointerEvent) => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);

      const movedDist = Math.hypot(ev.clientX - originX, ev.clientY - originY);
      if (hitEl(getTargetEl(), ev.clientX, ev.clientY, 32)) {
        if (kind === 'flask') {
          labAudio.playGlassClink();
          onPlaceFlaskInBath();
        } else if (kind === 'cone') {
          labAudio.playSoftPop();
          onPlaceConeInFunnel();
        } else if (kind === 'filter045') {
          labAudio.playSoftPop();
          onAttachFilter045();
        }
      } else if (kind === 'filter045' && movedDist < 8) {
        // Mobile-friendly tap-to-snap fallback for 0.45 µm disc filter
        labAudio.playSoftPop();
        onAttachFilter045();
      }
      setDragState(null);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  };

  // Trigger Scene 3 transition cleanly once vial reaches 100%
  const triggerVialCompleteIfReady = () => {
    if (benchRef.current.vialVolumePct >= 100 && !completedVialRef.current) {
      completedVialRef.current = true;
      labAudio.playQuizChime(true);
      window.setTimeout(() => onCompleteToHplc(), 380);
    }
  };

  // Direct pointer-captured cumulative plunger drag:
  // - Drag UP (70 px => +100%): draws filtrate cumulatively across strokes
  // - Drag DOWN (unlocked once syringe >= 30%): dispenses proportionally into 2 mL HPLC Vial
  const processPlungerMove = (clientY: number) => {
    const session = plungerSessionRef.current;
    if (!session) return;

    const currentSyringe = benchRef.current.syringeVolumePct;
    const currentVial = benchRef.current.vialVolumePct;

    // Track highest point reached during upward pull so reversing downward in the same gesture works smoothly
    if (clientY < session.minY && currentVial === 0) {
      session.minY = clientY;
      session.peakSyringePct = currentSyringe;
    }

    const upDy = clientY - session.startY;
    const downDy = clientY - session.minY;

    // 1) Upward draw (if moving above startY and dispensing hasn't started)
    if (upDy < 0 && currentVial === 0 && currentSyringe < 100) {
      const step = computeSyringePlungerStep({
        startSyringePct: session.startSyringePct,
        startVialPct: session.startVialPct,
        currentSyringePct: currentSyringe,
        currentVialPct: currentVial,
        dyPx: upDy,
        sensitivityPx: SYRINGE_DRAG_SENSITIVITY_PX,
      });
      if (step.action === 'draw') {
        session.peakSyringePct = Math.max(session.peakSyringePct, step.targetPct);
        setPlungerDragActive('draw');
        onDrawSyringe(step.targetPct);
      }
      return;
    }

    // 2) Downward dispense (unlocked as soon as syringe holds >= 30% filtrate)
    if (
      downDy > 0 &&
      (currentSyringe >= SYRINGE_MIN_DISPENSE_PCT || currentVial > 0) &&
      currentVial < 100
    ) {
      const step = computeSyringePlungerStep({
        startSyringePct: session.peakSyringePct,
        startVialPct: session.startVialPct,
        currentSyringePct: currentSyringe,
        currentVialPct: currentVial,
        dyPx: downDy,
        sensitivityPx: SYRINGE_DRAG_SENSITIVITY_PX,
      });
      if (step.action === 'dispense') {
        setPlungerDragActive('dispense');
        onDispenseToVial(step.targetPct);
        if (step.targetPct >= 100) {
          benchRef.current = { ...benchRef.current, vialVolumePct: 100 };
          triggerVialCompleteIfReady();
        }
      }
    }
  };

  const endPlungerDrag = (e?: React.PointerEvent<HTMLDivElement>) => {
    const session = plungerSessionRef.current;
    if (!session) return;
    if (e && session.captured) {
      try {
        if (e.currentTarget.hasPointerCapture(session.pointerId)) {
          e.currentTarget.releasePointerCapture(session.pointerId);
        }
      } catch {
        // Ignore release errors on synthetic events
      }
    }
    plungerSessionRef.current = null;
    setPlungerDragActive('idle');
    triggerVialCompleteIfReady();
  };

  const handlePlungerPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();

    let captured = false;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
      captured = true;
    } catch {
      captured = false;
    }

    plungerSessionRef.current = {
      pointerId: e.pointerId,
      captured,
      startY: e.clientY,
      minY: e.clientY,
      startSyringePct: benchRef.current.syringeVolumePct,
      startVialPct: benchRef.current.vialVolumePct,
      peakSyringePct: benchRef.current.syringeVolumePct,
    };

    setPlungerDragActive(
      canDispenseSyringe(benchRef.current) && benchRef.current.syringeVolumePct >= 100
        ? 'dispense'
        : 'draw'
    );

    // Fallback listeners ONLY when pointer capture is unavailable
    if (!captured) {
      const onWinMove = (ev: PointerEvent) => {
        if (plungerSessionRef.current?.pointerId === ev.pointerId) {
          processPlungerMove(ev.clientY);
        }
      };
      const onWinUp = (ev: PointerEvent) => {
        if (plungerSessionRef.current?.pointerId === ev.pointerId) {
          window.removeEventListener('pointermove', onWinMove);
          window.removeEventListener('pointerup', onWinUp);
          window.removeEventListener('pointercancel', onWinUp);
          endPlungerDrag();
        }
      };
      window.addEventListener('pointermove', onWinMove);
      window.addEventListener('pointerup', onWinUp);
      window.addEventListener('pointercancel', onWinUp);
    }
  };

  const handlePlungerPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const session = plungerSessionRef.current;
    if (!session || session.pointerId !== e.pointerId || !session.captured) return;
    e.preventDefault();
    processPlungerMove(e.clientY);
  };

  const handlePlungerPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const session = plungerSessionRef.current;
    if (!session || session.pointerId !== e.pointerId) return;
    endPlungerDrag(e);
  };

  const sonicateMins = Math.floor((bench.sonicateProgress / 100) * 5);
  const sonicateSecs = Math.floor(((bench.sonicateProgress / 100) * 300) % 60);
  const bathTimerText = bench.sonicated
    ? '05:00'
    : `0${sonicateMins}:${String(sonicateSecs).padStart(2, '0')}`;

  // Filtration internal phase: paper fold -> funnel -> syringe+vial
  const gravityDone = bench.beakerFiltratePct >= 100;
  const syringeCanDispense = canDispenseSyringe(bench);
  const remainingSyringePct = getRemainingSyringePct(bench);

  return (
    <div
      data-testid="hplc-scene-prep"
      className="w-full h-full flex flex-col items-center justify-between px-3 sm:px-6 pt-1 pb-2 relative overflow-hidden"
    >
      {/* Compact Sub-stage Switcher Pill */}
      <div
        className={`shrink-0 flex items-center gap-1.5 bg-white/85 border border-slate-200 rounded-full p-1 shadow-xs z-10 ${
          isShortLandscape ? 'mb-1' : 'mb-1.5'
        }`}
      >
        <button
          type="button"
          data-testid="prep-sub-dilution"
          onClick={() => {
            labAudio.playClick();
            onChangeSubStage('dilution');
          }}
          className={`rounded-full font-extrabold transition-colors cursor-pointer inline-flex items-center gap-1.5 ${
            isShortLandscape ? 'px-2.5 py-0.5 text-[10px]' : 'px-3 py-1 text-[11px]'
          } ${
            subStage === 'dilution'
              ? 'bg-sky-500 text-white'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Waves className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{t('hplcStudio.subStageDilution')}</span>
        </button>

        <button
          type="button"
          data-testid="prep-sub-filtration"
          disabled={bench.flaskSolventMl < 100}
          onClick={() => {
            labAudio.playClick();
            onChangeSubStage('filtration');
          }}
          className={`rounded-full font-extrabold transition-colors inline-flex items-center gap-1.5 ${
            isShortLandscape ? 'px-2.5 py-0.5 text-[10px]' : 'px-3 py-1 text-[11px]'
          } ${
            subStage === 'filtration'
              ? 'bg-sky-500 text-white cursor-pointer'
              : bench.flaskSolventMl >= 100
                ? 'text-emerald-700 bg-emerald-50 hover:bg-emerald-100 cursor-pointer'
                : 'text-slate-400 cursor-not-allowed'
          }`}
        >
          <Filter className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{t('hplcStudio.subStageFiltration')}</span>
        </button>
      </div>

      {/* Sub-stage Body */}
      <div className="flex-1 min-h-0 w-full max-w-5xl flex items-center justify-center relative">
        <AnimatePresence mode="wait">
          {subStage === 'dilution' ? (
            <motion.div
              key="sub-dilution"
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 20 }}
              transition={{ duration: 0.22 }}
              className={`w-full flex items-center justify-center flex-nowrap ${
                isShortLandscape
                  ? 'gap-6'
                  : 'gap-5 sm:gap-12 flex-wrap sm:flex-nowrap'
              }`}
            >
              {/* LEFT: Centered Hero 100 mL Volumetric Flask + Tilted Reagent Bottle Pouring Animation */}
              <div className="flex flex-col items-center relative">
                {/* Hold-to-Dispense Diluent Trigger Button */}
                <button
                  type="button"
                  data-testid="hplc-diluent-nozzle"
                  disabled={bench.flaskSolventMl >= 100 || bench.flaskInBath}
                  onContextMenu={(e) => e.preventDefault()}
                  onPointerDown={(e) => {
                    e.preventDefault();
                    safeSetPointerCapture(e.currentTarget, e.pointerId);
                    setPouringDiluent(true);
                  }}
                  onPointerUp={(e) => {
                    safeReleasePointerCapture(e.currentTarget, e.pointerId);
                    setPouringDiluent(false);
                  }}
                  onPointerLeave={() => setPouringDiluent(false)}
                  onPointerCancel={() => setPouringDiluent(false)}
                  onLostPointerCapture={() => setPouringDiluent(false)}
                  className={`rounded-2xl border-2 border-b-4 font-extrabold inline-flex items-center gap-2 transition-all touch-none select-none ${
                    isShortLandscape
                      ? 'mb-1 px-3 py-1 text-[11px]'
                      : 'mb-1.5 px-3.5 py-2 text-xs'
                  } ${
                    bench.flaskSolventMl >= 100
                      ? 'bg-emerald-50 border-emerald-300 text-emerald-700 cursor-default'
                      : pouringDiluent
                        ? 'bg-sky-500 border-sky-700 text-white translate-y-0.5 border-b-2 shadow-md shadow-sky-300/60 cursor-pointer'
                        : 'bg-sky-50 hover:bg-sky-100 border-sky-300 text-sky-900 cursor-pointer'
                  }`}
                >
                  <Droplets
                    className={`w-4 h-4 shrink-0 ${pouringDiluent ? 'animate-bounce' : ''}`}
                    aria-hidden="true"
                  />
                  <span>
                    {bench.flaskSolventMl >= 100
                      ? '100 / 100 mL ✓'
                      : t('hplcStudio.holdDiluentHint')}
                  </span>
                </button>

                {/* Volumetric Flask + Tilted Solvent Bottle + Continuous Liquid Stream Stage */}
                <div
                  className={`relative flex flex-col items-center ${
                    isShortLandscape ? 'pt-6 px-6' : 'pt-12 sm:pt-14 px-8 sm:px-10'
                  }`}
                >
                  {/* Interactive Borosilicate Solvent Bottle (tilts over flask neck when pouring!) */}
                  {!bench.flaskInBath && (
                    <motion.button
                      type="button"
                      data-testid="hplc-solvent-bottle"
                      disabled={bench.flaskSolventMl >= 100}
                      aria-label={t('hplcStudio.holdDiluentHint')}
                      onContextMenu={(e) => e.preventDefault()}
                      onPointerDown={(e) => {
                        if (bench.flaskSolventMl >= 100) return;
                        e.preventDefault();
                        safeSetPointerCapture(e.currentTarget, e.pointerId);
                        setPouringDiluent(true);
                      }}
                      onPointerUp={(e) => {
                        safeReleasePointerCapture(e.currentTarget, e.pointerId);
                        setPouringDiluent(false);
                      }}
                      onPointerLeave={() => setPouringDiluent(false)}
                      onPointerCancel={() => setPouringDiluent(false)}
                      onLostPointerCapture={() => setPouringDiluent(false)}
                      animate={
                        pouringDiluent
                          ? { rotate: -62, x: -24, y: 18 }
                          : { rotate: -10, x: 0, y: 0 }
                      }
                      transition={{ type: 'spring', stiffness: 250, damping: 20 }}
                      style={{ transformOrigin: '24% 14%' }}
                      className={`absolute top-0 right-1 sm:right-2 z-30 touch-none select-none focus-visible:outline-2 focus-visible:outline-sky-500 rounded-xl ${
                        bench.flaskSolventMl >= 100
                          ? 'opacity-45 cursor-default'
                          : 'cursor-pointer'
                      }`}
                    >
                      <svg
                        viewBox="0 0 74 92"
                        className={`drop-shadow-md ${
                          isShortLandscape ? 'w-12 h-15' : 'w-14 h-18 sm:w-16 sm:h-20'
                        }`}
                        aria-hidden="true"
                      >
                        <defs>
                          <linearGradient
                            id="diluentBottleFluid"
                            x1="0"
                            y1="0"
                            x2="0"
                            y2="1"
                          >
                            <stop offset="0%" stopColor="#7DD3FC" stopOpacity="0.88" />
                            <stop offset="100%" stopColor="#0284C7" stopOpacity="0.82" />
                          </linearGradient>
                        </defs>
                        {/* Pouring Lip & Neck */}
                        <path
                          d="M27 8 H47 V24 L58 34 V82 C58 86 55 89 51 89 H23 C19 89 16 86 16 82 V34 L27 24 Z"
                          fill="rgba(255,255,255,0.9)"
                          stroke="#64748B"
                          strokeWidth="2.4"
                          strokeLinejoin="round"
                        />
                        {/* Liquid Inside Reagent Bottle */}
                        <path
                          d={
                            pouringDiluent
                              ? 'M18 39 Q36 33 56 46 V82 C56 85 54 87 51 87 H23 C20 87 18 85 18 82 Z'
                              : 'M18 46 Q37 43 56 46 V82 C56 85 54 87 51 87 H23 C20 87 18 85 18 82 Z'
                          }
                          fill="url(#diluentBottleFluid)"
                        />
                        {/* Pouring Rim Ring */}
                        <rect
                          x="25"
                          y="6"
                          width="24"
                          height="5"
                          rx="2.5"
                          fill="#0EA5E9"
                          stroke="#0369A1"
                          strokeWidth="1.4"
                        />
                        {/* Crisp Generic Solvent Label */}
                        <rect
                          x="21"
                          y="49"
                          width="32"
                          height="24"
                          rx="4"
                          fill="rgba(255,255,255,0.94)"
                          stroke="#CBD5E1"
                          strokeWidth="1.2"
                        />
                        <text
                          x="37"
                          y="59.5"
                          textAnchor="middle"
                          fontSize="7"
                          fontWeight="800"
                          fill="#0369A1"
                          fontFamily="JetBrains Mono, monospace"
                        >
                          MeOH
                        </text>
                        <text
                          x="37"
                          y="68.5"
                          textAnchor="middle"
                          fontSize="6.5"
                          fontWeight="700"
                          fill="#475569"
                          fontFamily="JetBrains Mono, monospace"
                        >
                          / H₂O
                        </text>
                        {/* Glass Specular Sheen */}
                        <line
                          x1="21"
                          y1="35"
                          x2="21"
                          y2="80"
                          stroke="#FFFFFF"
                          strokeOpacity="0.7"
                          strokeWidth="2.5"
                          strokeLinecap="round"
                        />
                      </svg>
                    </motion.button>
                  )}

                  {/* Animated Continuous Flowing Liquid Stream (Spout -> Flask Neck -> Exact Liquid Surface) */}
                  {pouringDiluent && !bench.flaskInBath && (() => {
                    const streamEndY =
                      bench.flaskSolventMl <= 85
                        ? Math.round(212 - (bench.flaskSolventMl / 85) * 92)
                        : Math.round(120 - ((bench.flaskSolventMl - 85) / 15) * 52);
                    return (
                      <svg
                        data-testid="hplc-pour-stream"
                        viewBox="0 0 120 225"
                        fill="none"
                        aria-hidden="true"
                        className={`pointer-events-none absolute top-4 left-1/2 -translate-x-1/2 w-[120px] z-20 overflow-visible ${
                          isShortLandscape ? 'h-[155px]' : 'h-[212px] sm:h-[234px]'
                        }`}
                      >
                        <defs>
                          <linearGradient
                            id="hplcPourStreamGrad"
                            x1="0"
                            y1="0"
                            x2="0"
                            y2="1"
                          >
                            <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.95" />
                            <stop offset="55%" stopColor="#0EA5E9" stopOpacity="0.92" />
                            <stop offset="100%" stopColor="#7DD3FC" stopOpacity="0.88" />
                          </linearGradient>
                        </defs>
                        {/* Main pouring arc exiting bottle spout into flask neck down to rising meniscus */}
                        <path
                          d={`M 83 18 Q 62 20 60 44 L 60 ${streamEndY}`}
                          stroke="url(#hplcPourStreamGrad)"
                          strokeWidth="6"
                          strokeLinecap="round"
                        />
                        {/* Animated downward specular flow dashes */}
                        <path
                          d={`M 83 18 Q 62 20 60 44 L 60 ${streamEndY}`}
                          stroke="#E0F2FE"
                          strokeWidth="2.4"
                          strokeLinecap="round"
                          strokeDasharray="6 6"
                          className="animate-hplc-stream"
                        />
                        {/* Splash impact ellipse directly on rising liquid surface */}
                        <ellipse
                          cx="60"
                          cy={streamEndY}
                          rx="13"
                          ry="3.6"
                          fill="#BAE6FD"
                          fillOpacity="0.88"
                          stroke="#0EA5E9"
                          strokeWidth="1.2"
                          className="animate-hplc-ripple"
                        />
                      </svg>
                    );
                  })()}

                  {/* Draggable 100 mL Borosilicate Volumetric Flask */}
                  <div
                    data-testid="hplc-volumetric-flask"
                    onPointerDown={(e) => {
                      if (
                        bench.flaskSolventMl >= 100 &&
                        !bench.flaskInBath &&
                        !bench.sonicated
                      ) {
                        startPhysicalDrag('flask', e);
                      }
                    }}
                    className={`relative flex flex-col items-center transition-all touch-none select-none ${
                      bench.flaskSolventMl >= 100 && !bench.flaskInBath && !bench.sonicated
                        ? 'cursor-grab active:cursor-grabbing hover:scale-[1.03]'
                        : ''
                    } ${bench.flaskInBath ? 'opacity-30 scale-90' : ''}`}
                  >
                    {/* Flared Glass Pouring Lip */}
                    <div className="w-9 h-1.5 rounded-full bg-white/90 border border-slate-300 shadow-xs z-10" />

                    {/* Flask Neck + 100 mL Calibration Mark */}
                    <div
                      className={`w-7 -mt-0.5 bg-white/75 border-2 border-b-0 border-slate-300 relative overflow-hidden ${
                        isShortLandscape ? 'h-14' : 'h-20 sm:h-24'
                      }`}
                    >
                      {/* Etched 100 mL Calibration Ring */}
                      <div
                        className={`absolute inset-x-0 top-5 border-t-2 z-10 transition-colors ${
                          bench.flaskSolventMl >= 100
                            ? 'border-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.7)]'
                            : 'border-sky-500/85'
                        }`}
                      />
                      {/* Liquid climbing neck from 85 mL -> 100 mL */}
                      {bench.flaskSolventMl > 85 && (
                        <div
                          className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-sky-300/85 to-sky-200/75 transition-all duration-75"
                          style={{
                            height: `${Math.min(78, ((bench.flaskSolventMl - 85) / 15) * 76)}%`,
                          }}
                        >
                          <div className="absolute inset-x-0 top-0 h-1 bg-sky-500/50 rounded-b-full" />
                        </div>
                      )}
                    </div>

                    {/* External 100 mL Etched Mark Callout */}
                    <span
                      dir="ltr"
                      className={`absolute top-5 end-0 sm:-end-1 font-lab-mono text-[9px] font-extrabold px-1 rounded ${
                        bench.flaskSolventMl >= 100
                          ? 'text-emerald-700 bg-emerald-50 border border-emerald-200'
                          : 'text-sky-700'
                      }`}
                    >
                      100 mL
                    </span>

                    {/* Flat-Bottom Pear Bulb */}
                    <div
                      className={`-mt-1 rounded-t-[46%] rounded-b-3xl bg-white/82 border-2 border-slate-300 shadow-lg relative overflow-hidden ${
                        isShortLandscape ? 'w-28 h-20' : 'w-32 sm:w-40 h-26 sm:h-32'
                      }`}
                    >
                      {/* Rising Liquid Body (0 -> 85 mL fills bulb smoothly to 100%) */}
                      <div
                        data-testid="hplc-flask-liquid-level"
                        className={`absolute inset-x-0 bottom-0 transition-all duration-75 ${
                          bench.sonicated
                            ? 'bg-gradient-to-t from-sky-400/65 via-sky-200/55 to-sky-100/40'
                            : 'bg-gradient-to-t from-sky-300/85 via-sky-200/75 to-sky-100/55'
                        }`}
                        style={{
                          height: `${Math.min(100, (bench.flaskSolventMl / 85) * 100)}%`,
                        }}
                      >
                        {/* Animated Meniscus Surface Rim + Ripples while Pouring */}
                        {bench.flaskSolventMl > 0 && (
                          <div
                            className={`absolute inset-x-0 top-0 h-2 bg-gradient-to-b from-white/80 to-sky-400/35 border-t border-sky-400/70 ${
                              pouringDiluent ? 'animate-hplc-ripple' : ''
                            }`}
                          />
                        )}

                        {/* Sparkling Rising Bubbles During Active Pour */}
                        {pouringDiluent && bench.flaskSolventMl > 4 && (
                          <div className="pointer-events-none absolute inset-0 overflow-hidden">
                            <span
                              className="animate-hplc-bubble absolute bottom-2 left-[34%] w-2 h-2 rounded-full bg-white/85 border border-sky-300"
                              style={{ animationDelay: '0ms' }}
                            />
                            <span
                              className="animate-hplc-bubble absolute bottom-1 left-[52%] w-1.5 h-1.5 rounded-full bg-white/90 border border-sky-300"
                              style={{ animationDelay: '180ms' }}
                            />
                            <span
                              className="animate-hplc-bubble absolute bottom-3 left-[64%] w-2 h-2 rounded-full bg-white/80 border border-sky-300"
                              style={{ animationDelay: '360ms' }}
                            />
                            <span
                              className="animate-hplc-bubble absolute bottom-2 left-[43%] w-1.5 h-1.5 rounded-full bg-sky-100 border border-sky-400"
                              style={{ animationDelay: '520ms' }}
                            />
                          </div>
                        )}
                      </div>

                      {/* Glass Specular Vertical Reflection */}
                      <div className="pointer-events-none absolute top-4 bottom-4 start-3 w-1.5 rounded-full bg-white/60" />

                      {/* Undissolved Paracetamol Powder Swirl (clears after sonication!) */}
                      {bench.flaskPowderMg > 0 && !bench.sonicated && (
                        <div className="absolute inset-x-5 bottom-1.5 h-3.5 rounded-full bg-white/95 border border-slate-200 shadow-xs" />
                      )}

                      {/* Live JetBrains Mono Volume & Mass Readout */}
                      <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                        <span
                          dir="ltr"
                          data-testid="hplc-flask-volume-readout"
                          className="font-lab-mono text-sm sm:text-base font-extrabold text-slate-900 bg-white/70 backdrop-blur-[2px] px-2 py-0.5 rounded-lg border border-white/80 shadow-2xs tabular-nums"
                        >
                          {bench.flaskSolventMl} / 100 mL
                        </span>
                        <span
                          dir="ltr"
                          className="font-lab-mono text-[10px] font-bold text-slate-600 mt-0.5 tabular-nums"
                        >
                          {bench.flaskPowderMg.toFixed(1)} mg
                        </span>
                      </div>
                    </div>
                    <div className="w-32 sm:w-40 h-3.5 rounded-full studio-contact-shadow mt-1" />
                  </div>
                </div>

                {bench.flaskSolventMl >= 100 && !bench.flaskInBath && !bench.sonicated && (
                  <span className="mt-1 text-[11px] font-extrabold text-sky-700 bg-sky-50 border border-sky-200 px-3 py-1 rounded-full">
                    {t('hplcStudio.dragFlaskToBathHint')}
                  </span>
                )}
              </div>

              {/* RIGHT: Sleek Digital Ultrasonic Bath */}
              <div
                ref={bathRef}
                data-testid="hplc-ultrasonic-bath"
                className={`rounded-3xl bg-gradient-to-b from-slate-100 via-white to-slate-200 border-2 shadow-xl flex flex-col transition-all ${
                  isShortLandscape
                    ? 'w-56 p-2.5 gap-2'
                    : 'w-60 sm:w-76 p-3 sm:p-4 gap-2.5 sm:gap-3'
                } ${
                  dragState?.kind === 'flask' && dragState.overTarget
                    ? 'border-sky-500 ring-4 ring-sky-200 scale-[1.03]'
                    : bench.bathSwitchOn
                      ? 'border-sky-400 ring-4 ring-sky-200/60'
                      : 'border-slate-300'
                }`}
              >
                {/* Stainless Water Tank with Live Ripple Canvas */}
                <div
                  className={`relative rounded-2xl bg-gradient-to-b from-sky-100/90 to-sky-300/80 border-2 border-slate-300 overflow-hidden flex items-end justify-center pb-2 shadow-inner ${
                    isShortLandscape ? 'h-20' : 'h-24 sm:h-34'
                  }`}
                >
                  <canvas
                    ref={rippleCanvasRef}
                    width={240}
                    height={120}
                    className="pointer-events-none absolute inset-0 w-full h-full"
                  />

                  {bench.flaskInBath ? (
                    <motion.div
                      animate={
                        bench.bathSwitchOn
                          ? { x: [-1.5, 1.5, -1.5], y: [0, -1, 0] }
                          : {}
                      }
                      transition={{ repeat: Infinity, duration: 0.16 }}
                      className="relative z-10 flex flex-col items-center"
                    >
                      <div className="w-5 h-10 bg-white/85 border-2 border-b-0 border-slate-400 rounded-t-sm" />
                      <div className="w-18 h-14 -mt-0.5 rounded-t-[45%] rounded-b-2xl bg-sky-200/85 border-2 border-slate-400 flex items-center justify-center">
                        <span className="font-lab-mono text-[9px] font-extrabold text-slate-700">
                          100mL
                        </span>
                      </div>
                    </motion.div>
                  ) : (
                    <span className="text-[11px] font-extrabold text-sky-900/70 mb-6 sm:mb-8">
                      {bench.sonicated
                        ? t('hplcStudio.statusSonicated') + ' ✓'
                        : t('hplcBench.itemBath')}
                    </span>
                  )}
                </div>

                {/* Ultrasonic Digital Panel + Physical PWR Switch */}
                <div
                  className={`rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between gap-2 ${
                    isShortLandscape ? 'px-2.5 py-1.5' : 'px-3 py-2'
                  }`}
                >
                  <div className="flex flex-col leading-none">
                    <span
                      dir="ltr"
                      data-testid="ultrasonic-chassis-label"
                      className="font-lab-mono text-[8.5px] sm:text-[9px] font-bold text-slate-400 tracking-tight whitespace-nowrap"
                    >
                      ULTRASONIC BATH • 40 kHz
                    </span>
                    <span
                      dir="ltr"
                      data-testid="bath-timer-readout"
                      className={`font-lab-mono font-extrabold text-sky-300 tabular-nums mt-0.5 ${
                        isShortLandscape ? 'text-base' : 'text-lg'
                      }`}
                    >
                      {bathTimerText}
                    </span>
                  </div>

                  <button
                    type="button"
                    data-testid="bath-power-switch"
                    onClick={onFlipBathSwitch}
                    disabled={!bench.flaskInBath || bench.bathSwitchOn || bench.sonicated}
                    className={`tactile-btn h-9 px-3.5 rounded-xl font-lab-mono text-xs font-extrabold ${
                      bench.sonicated
                        ? 'bg-emerald-500 border-emerald-600 text-white'
                        : bench.bathSwitchOn
                          ? 'bg-amber-400 border-amber-500 text-slate-950'
                          : bench.flaskInBath
                            ? 'bg-rose-500 hover:bg-rose-400 border-rose-600 text-white ring-2 ring-rose-300 cursor-pointer'
                            : 'bg-slate-800 border-slate-700 text-slate-500 cursor-not-allowed'
                    }`}
                  >
                    {bench.sonicated ? 'DONE' : bench.bathSwitchOn ? 'ON' : 'PWR'}
                  </button>
                </div>

                {/* Smooth Next Prompt once Flask is Filled (allows skipping sonication too!) */}
                {bench.flaskSolventMl >= 100 && !bench.bathSwitchOn && (
                  <button
                    type="button"
                    data-testid="proceed-to-filtration-btn"
                    onClick={() => {
                      labAudio.playClick();
                      onChangeSubStage('filtration');
                    }}
                    className={`tactile-btn w-full py-2 rounded-xl text-xs font-extrabold cursor-pointer inline-flex items-center justify-center gap-1.5 ${
                      bench.sonicated
                        ? 'bg-emerald-500 hover:bg-emerald-600 border-emerald-600 text-white'
                        : 'bg-white hover:bg-slate-50 border-slate-300 text-slate-700'
                    }`}
                  >
                    <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{t('hplcStudio.proceedToFilterHint')}</span>
                  </button>
                )}
              </div>
            </motion.div>
          ) : (
            /* SUB-STAGE 2B: Inline Filter Paper Fold -> Funnel -> Syringe + 0.45 µm Filter -> 2 mL Vial */
            <motion.div
              key="sub-filtration"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              transition={{ duration: 0.22 }}
              className="w-full flex items-center justify-center gap-5 sm:gap-10"
            >
              {!gravityDone ? (
                /* PHASE 2B-1: Swipe-to-Fold Filter Paper + Glass Funnel */
                <div className="w-full flex items-center justify-center gap-6 sm:gap-12 flex-wrap sm:flex-nowrap">
                  {/* Interactive Swipe-to-Fold Filter Paper */}
                  <div className="flex flex-col items-center gap-2.5">
                    {bench.filterFoldStage < 2 ? (
                      <div
                        data-testid="inline-filter-paper-swipe"
                        onPointerDown={(e) => {
                          e.preventDefault();
                          swipeStartRef.current = { x: e.clientX, y: e.clientY };
                        }}
                        onPointerUp={(e) => {
                          const start = swipeStartRef.current;
                          swipeStartRef.current = null;
                          if (!start) return;
                          const dist = Math.hypot(
                            e.clientX - start.x,
                            e.clientY - start.y
                          );
                          // Support both direct swipe gesture and quick tap-fold on accessibility devices
                          if (dist >= 22 || dist < 12) {
                            labAudio.playSoftPop();
                            onAdvanceFilterFold();
                          }
                        }}
                        className={`rounded-3xl bg-white/90 border-2 border-dashed border-sky-300 shadow-md flex items-center justify-center cursor-pointer touch-none hover:border-sky-500 transition-colors ${
                          isShortLandscape ? 'w-36 h-36' : 'w-44 h-44 sm:w-52 sm:h-52'
                        }`}
                      >
                        <motion.div
                          key={bench.filterFoldStage}
                          initial={{ scale: 0.9, rotate: -6 }}
                          animate={{ scale: 1, rotate: 0 }}
                          transition={{ type: 'spring', stiffness: 280, damping: 20 }}
                          className="flex items-center justify-center"
                        >
                          {bench.filterFoldStage === 0 ? (
                            <div className="w-32 h-32 sm:w-36 sm:h-36 rounded-full bg-gradient-to-br from-white to-slate-100 border-2 border-slate-300 shadow-md flex items-center justify-center">
                              <div className="w-full border-t-2 border-dashed border-sky-400/80" />
                            </div>
                          ) : (
                            <div className="w-36 h-20 rounded-t-full bg-gradient-to-b from-white to-slate-100 border-2 border-slate-300 shadow-md flex items-center justify-center relative">
                              <div className="h-full border-s-2 border-dashed border-sky-400/80" />
                            </div>
                          )}
                        </motion.div>
                      </div>
                    ) : (
                      /* Folded Paper Cone — Drag into Funnel! */
                      <div
                        data-testid="inline-folded-cone"
                        onPointerDown={(e) => {
                          if (!bench.conePlacedInFunnel) startPhysicalDrag('cone', e);
                        }}
                        className={`rounded-3xl bg-white/90 border-2 flex flex-col items-center justify-center gap-2 shadow-md touch-none ${
                          isShortLandscape ? 'w-36 h-36' : 'w-44 h-44 sm:w-52 sm:h-52'
                        } ${
                          bench.conePlacedInFunnel
                            ? 'border-emerald-300 opacity-50'
                            : 'border-emerald-400 ring-4 ring-emerald-100 cursor-grab active:cursor-grabbing'
                        }`}
                      >
                        <svg
                          viewBox="0 0 120 120"
                          className={isShortLandscape ? 'w-22 h-22' : 'w-28 h-28'}
                          aria-hidden="true"
                        >
                          <polygon
                            points="18,22 102,22 60,104"
                            fill="#FFFFFF"
                            stroke="#94A3B8"
                            strokeWidth="3"
                          />
                          <line
                            x1="60"
                            y1="22"
                            x2="60"
                            y2="104"
                            stroke="#CBD5E1"
                            strokeWidth="2"
                            strokeDasharray="4 3"
                          />
                        </svg>
                        <span className="font-lab-mono text-[11px] font-extrabold text-emerald-700">
                          {bench.conePlacedInFunnel ? 'In Funnel ✓' : 'Cone Ready'}
                        </span>
                      </div>
                    )}

                    <span className="text-xs font-extrabold text-slate-700 bg-white/90 border border-slate-200 px-3 py-1 rounded-full">
                      {bench.filterFoldStage < 2
                        ? `${t('hplcStudio.swipePaperHint')} (${bench.filterFoldStage}/2)`
                        : t('hplcStudio.dragConeHint')}
                    </span>
                  </div>

                  {/* Centered Glass Funnel + Collection Beaker */}
                  <div className="flex flex-col items-center gap-2.5">
                    {bench.conePlacedInFunnel && (
                      <button
                        type="button"
                        data-testid="pour-flask-funnel-btn"
                        onPointerDown={(e) => {
                          e.preventDefault();
                          safeSetPointerCapture(e.currentTarget, e.pointerId);
                          setPouringFunnel(true);
                        }}
                        onPointerUp={(e) => {
                          safeReleasePointerCapture(e.currentTarget, e.pointerId);
                          setPouringFunnel(false);
                        }}
                        onPointerLeave={() => setPouringFunnel(false)}
                        onPointerCancel={() => setPouringFunnel(false)}
                        onLostPointerCapture={() => setPouringFunnel(false)}
                        className={`px-3.5 py-2 rounded-2xl border-2 border-b-4 text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer touch-none ${
                          pouringFunnel
                            ? 'bg-sky-500 border-sky-700 text-white translate-y-0.5 border-b-2'
                            : 'bg-sky-50 hover:bg-sky-100 border-sky-300 text-sky-900'
                        }`}
                      >
                        <Droplets className="w-4 h-4" aria-hidden="true" />
                        <span>{t('hplcStudio.pourFlaskFunnelHint')}</span>
                      </button>
                    )}

                    <div
                      ref={funnelRef}
                      data-testid="inline-funnel-target"
                      className={`relative flex flex-col items-center p-4 rounded-3xl transition-all ${
                        dragState?.kind === 'cone' && dragState.overTarget
                          ? 'bg-emerald-50 ring-4 ring-emerald-300 scale-105'
                          : ''
                      }`}
                    >
                      {/* Glass Funnel SVG */}
                      <svg
                        viewBox="0 0 120 90"
                        className={`-mb-3 z-10 ${isShortLandscape ? 'w-24 h-18' : 'w-28 h-22'}`}
                        aria-hidden="true"
                      >
                        <polygon
                          points="14,10 106,10 68,54 68,86 52,86 52,54"
                          fill="rgba(255,255,255,0.82)"
                          stroke="#94A3B8"
                          strokeWidth="3"
                        />
                        {bench.conePlacedInFunnel && (
                          <polygon
                            points="22,12 98,12 60,52"
                            fill="#F8FAFC"
                            stroke="#0EA5E9"
                            strokeWidth="2.5"
                          />
                        )}
                      </svg>

                      {/* Filtrate Collection Beaker */}
                      <div
                        className={`rounded-b-2xl rounded-t-xs bg-white/80 border-2 border-slate-300 shadow-lg relative overflow-hidden flex items-center justify-center ${
                          isShortLandscape ? 'w-24 h-20' : 'w-28 sm:w-32 h-24 sm:h-28'
                        }`}
                      >
                        <div
                          className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-sky-300/75 to-sky-100/50 transition-all duration-100"
                          style={{ height: `${bench.beakerFiltratePct}%` }}
                        />
                        <span className="relative z-10 font-lab-mono text-xs font-extrabold text-slate-800">
                          {bench.beakerFiltratePct}%
                        </span>
                      </div>
                      <div className="w-28 h-3 rounded-full studio-contact-shadow mt-1" />
                    </div>
                  </div>
                </div>
              ) : (
                /* PHASE 2B-2: Centered Syringe + Snap-on 0.45 µm Disc Filter -> 2 mL HPLC Vial */
                <div className="w-full flex items-center justify-center gap-5 sm:gap-10 flex-wrap sm:flex-nowrap">
                  {/* START: Optional Snap-on 0.45 µm Membrane Disc Filter */}
                  <div className="flex flex-col items-center gap-2">
                    <div
                      data-testid="inline-filter-045-disc"
                      onPointerDown={(e) => {
                        if (!bench.syringeFilterAttached) {
                          startPhysicalDrag('filter045', e);
                        }
                      }}
                      className={`w-28 sm:w-34 rounded-2xl border-2 p-3 flex flex-col items-center gap-2 shadow-sm touch-none transition-all ${
                        bench.syringeFilterAttached
                          ? 'bg-emerald-50 border-emerald-300 text-emerald-800 opacity-65'
                          : 'bg-white border-cyan-400 ring-4 ring-cyan-100 cursor-grab active:cursor-grabbing hover:scale-105'
                      }`}
                    >
                      <div className="w-12 h-12 rounded-full bg-gradient-to-br from-cyan-400 to-sky-600 border-2 border-white shadow-md flex items-center justify-center text-white font-lab-mono text-[10px] font-extrabold">
                        0.45µm
                      </div>
                      <span className="text-[10px] sm:text-[11px] font-extrabold text-center leading-tight">
                        {bench.syringeFilterAttached
                          ? t('hplcStudio.filterAttachedBadge')
                          : t('hplcStudio.snapFilterHint')}
                      </span>
                    </div>

                    {syringeCanDispense && !bench.syringeFilterAttached && (
                      <div className="max-w-[155px] rounded-xl bg-amber-50 border border-amber-300 px-2.5 py-1.5 text-[10px] font-bold text-amber-900 flex items-start gap-1.5">
                        <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
                        <span>{t('hplcStudio.skipFilterWarning')}</span>
                      </div>
                    )}
                  </div>

                  {/* CENTER HERO: Interactive Plunger Syringe (Pointer-Captured Cumulative Pull & >= 30% Dispense) */}
                  <div className="flex flex-col items-center">
                    {/* Draggable Plunger Top Handle (Generous Touch Hitbox) */}
                    <div
                      role="slider"
                      tabIndex={0}
                      aria-label={
                        syringeCanDispense
                          ? t('hplcStudio.pushSyringeHint')
                          : t('hplcStudio.pullSyringeHint')
                      }
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-valuenow={remainingSyringePct}
                      data-testid="inline-syringe-plunger"
                      data-syringe-pct={bench.syringeVolumePct}
                      data-remaining-pct={remainingSyringePct}
                      data-can-dispense={syringeCanDispense ? 'true' : 'false'}
                      onPointerDown={handlePlungerPointerDown}
                      onPointerMove={handlePlungerPointerMove}
                      onPointerUp={handlePlungerPointerUp}
                      onPointerCancel={handlePlungerPointerUp}
                      onLostPointerCapture={() => endPlungerDrag()}
                      onContextMenu={(e) => e.preventDefault()}
                      className="flex flex-col items-center px-5 pt-2 pb-0.5 -mt-2 cursor-ns-resize touch-none select-none group"
                    >
                      <div
                        className={`w-18 h-5 rounded-full border-2 shadow-md flex items-center justify-center gap-1 transition-all ${
                          plungerDragActive === 'dispense'
                            ? 'bg-emerald-500 border-emerald-700 ring-4 ring-emerald-200/90 scale-105'
                            : plungerDragActive === 'draw'
                              ? 'bg-sky-400 border-sky-700 ring-4 ring-sky-200/90 scale-105'
                              : syringeCanDispense
                                ? 'bg-emerald-500 group-hover:bg-emerald-400 border-emerald-700 ring-4 ring-emerald-200/75'
                                : 'bg-sky-500 group-hover:bg-sky-400 border-sky-700 ring-4 ring-sky-200/70'
                        }`}
                      >
                        <span className="text-[9px] font-black text-white leading-none select-none">
                          {bench.vialVolumePct > 0 || bench.syringeVolumePct >= 100
                            ? '▼'
                            : syringeCanDispense
                              ? '▲ ▼'
                              : '▲'}
                        </span>
                      </div>
                      <div
                        className="w-2.5 bg-slate-300 border-x border-slate-400 transition-[height] duration-75"
                        style={{
                          height: `${
                            isShortLandscape
                              ? 10 + remainingSyringePct * 0.25
                              : 16 + remainingSyringePct * 0.42
                          }px`,
                        }}
                      />
                    </div>

                    {/* Transparent Syringe Barrel with 30% Minimum Dispense Mark */}
                    <div
                      data-testid="inline-syringe-barrel"
                      className={`w-14 sm:w-16 rounded-b-xl bg-white/85 border-2 border-slate-400 shadow-lg relative overflow-hidden flex items-end justify-center ${
                        isShortLandscape ? 'h-22' : 'h-28 sm:h-32'
                      }`}
                    >
                      <div
                        className="w-full bg-gradient-to-t from-sky-400/80 via-sky-300/70 to-sky-100/55 transition-[height] duration-75"
                        style={{
                          height: `${remainingSyringePct}%`,
                        }}
                      />
                      {/* 30% minimum dispense threshold tick */}
                      <div
                        className={`absolute inset-x-0 border-t border-dashed pointer-events-none transition-colors ${
                          syringeCanDispense ? 'border-emerald-500/80' : 'border-slate-400/70'
                        }`}
                        style={{ bottom: `${SYRINGE_MIN_DISPENSE_PCT}%` }}
                      >
                        <span
                          className={`absolute right-1 -top-2.5 text-[7px] font-lab-mono font-extrabold ${
                            syringeCanDispense ? 'text-emerald-700' : 'text-slate-400'
                          }`}
                        >
                          30%
                        </span>
                      </div>
                      <span
                        data-testid="inline-syringe-pct"
                        className="absolute inset-0 flex items-center justify-center font-lab-mono text-[11px] font-extrabold text-slate-800 drop-shadow-[0_1px_1px_rgba(255,255,255,0.9)]"
                      >
                        {remainingSyringePct}%
                      </span>
                    </div>

                    {/* Luer Lock Tip + Snap Target for 0.45 µm Disc Filter */}
                    <div
                      ref={syringeTipRef}
                      data-testid="inline-syringe-tip"
                      className={`relative flex flex-col items-center pt-0.5 transition-all ${
                        dragState?.kind === 'filter045' && dragState.overTarget
                          ? 'scale-125'
                          : ''
                      }`}
                    >
                      {bench.syringeFilterAttached ? (
                        <div className="w-12 h-5 rounded-full bg-gradient-to-r from-cyan-500 to-sky-600 border-2 border-white shadow-md flex items-center justify-center text-[8px] font-lab-mono font-extrabold text-white">
                          0.45µm
                        </div>
                      ) : (
                        <div className="w-3 h-4 bg-slate-300 border border-slate-400 rounded-b-xs" />
                      )}
                      <div className="w-1 h-5 bg-slate-500 relative">
                        {(plungerDragActive === 'dispense' ||
                          (bench.vialVolumePct > 0 && bench.vialVolumePct < 100)) && (
                          <span className="absolute left-1/2 -translate-x-1/2 top-4 w-2 h-2.5 rounded-full bg-sky-400 animate-bounce shadow-xs" />
                        )}
                      </div>
                    </div>

                    <span
                      data-testid="inline-syringe-hint"
                      className={`mt-2 text-[11px] sm:text-xs font-extrabold border px-3 py-1 rounded-full text-center max-w-[230px] leading-snug transition-colors ${
                        syringeCanDispense
                          ? 'text-emerald-800 bg-emerald-50 border-emerald-200'
                          : 'text-sky-800 bg-sky-50 border-sky-200'
                      }`}
                    >
                      {bench.vialVolumePct > 0 || bench.syringeVolumePct >= 100
                        ? t('hplcStudio.pushSyringeHint')
                        : syringeCanDispense
                          ? t('hplcStudio.pullOrPushSyringeHint')
                          : t('hplcStudio.pullSyringeHint')}
                    </span>
                  </div>

                  {/* END: 2 mL HPLC Autosampler Vial */}
                  <div className="flex flex-col items-center gap-2">
                    <div
                      data-testid="inline-hplc-vial"
                      className="flex flex-col items-center"
                    >
                      {/* Septum Screw Cap */}
                      <div className="w-8 h-3.5 rounded-t-md bg-sky-600 border border-sky-800" />
                      {/* Glass Vial Body */}
                      <div
                        className={`w-12 sm:w-14 rounded-b-xl bg-white/85 border-2 border-slate-300 shadow-lg relative overflow-hidden flex items-center justify-center ${
                          isShortLandscape ? 'h-18' : 'h-22 sm:h-26'
                        }`}
                      >
                        <div
                          className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-emerald-400/80 to-sky-200/65 transition-[height] duration-75"
                          style={{ height: `${bench.vialVolumePct}%` }}
                        />
                        <span
                          data-testid="inline-vial-pct"
                          className="relative z-10 font-lab-mono text-[10px] font-extrabold text-slate-800"
                        >
                          {bench.vialVolumePct}%
                        </span>
                      </div>
                      <div className="w-14 h-2.5 rounded-full studio-contact-shadow mt-1" />
                    </div>
                    <span className="font-lab-mono text-[11px] font-extrabold text-slate-700">
                      HPLC Vial · 2 mL
                    </span>
                  </div>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Floating Drag Ghost */}
      {dragState && (
        <div
          style={{
            left: `${dragState.x}px`,
            top: `${dragState.y}px`,
            transform: 'translate(-50%, -50%)',
          }}
          className="fixed z-50 pointer-events-none"
        >
          {dragState.kind === 'flask' && (
            <div className="flex flex-col items-center scale-90">
              <div className="w-5 h-10 bg-white/90 border-2 border-sky-500 rounded-t-sm" />
              <div className="w-20 h-16 -mt-0.5 rounded-t-[45%] rounded-b-2xl bg-sky-200/90 border-2 border-sky-500 shadow-xl" />
            </div>
          )}
          {dragState.kind === 'cone' && (
            <svg viewBox="0 0 80 80" className="w-20 h-20 drop-shadow-lg">
              <polygon
                points="10,12 70,12 40,72"
                fill="#FFFFFF"
                stroke="#0EA5E9"
                strokeWidth="3"
              />
            </svg>
          )}
          {dragState.kind === 'filter045' && (
            <div className="w-12 h-12 rounded-full bg-gradient-to-br from-cyan-400 to-sky-600 border-2 border-white shadow-xl flex items-center justify-center text-white font-lab-mono text-[10px] font-extrabold">
              0.45µm
            </div>
          )}
        </div>
      )}
    </div>
  );
}
